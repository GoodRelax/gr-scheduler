# スケジュールの画像・スライド・表を GRS JSON に変える AI プロンプト

作図ソフト（PowerPoint など）や表計算ソフト（Excel など）で描いたスケジュール、またはその画面の画像を AI に渡し、GRS で開ける `GRS JSON` を作らせるためのプロンプトです。
色・グラデーション・形状・端のスロープ・横並びを、できるだけ元のスケジュールに合わせます。
英語版は [prompt-en.md](prompt-en.md) です。

## 使い方

1. 次の 2 つのファイルをダウンロードします。リンクを開き、ファイルの画面にあるダウンロードのボタン（Download raw file）を押します。git は要りません。
   - [grs-skeleton.json](grs-skeleton.json)（空の GRS 文書。スキーマに照らして通ることを確かめてある）
   - [grs-document.schema.json](../../spec/_source/grs-document.schema.json)（GRS JSON の形の正）
2. AI（画像とファイルを読めるもの）に、変えたいスケジュール（画像・スライドのファイル・表のファイル、どれでも可。複数でも可）と、1. の 2 つのファイルを添付します。
3. 下の「プロンプト」のブロックをそのまま貼ります。`［ ］` の所は書き換えます。
4. AI が返した JSON を `〜.json` として保存し、GRS の開く操作で開きます。
5. AI が挙げた「推定したこと」の表を見て、主な日付・色・タスクグループの分け方を原本と照らします。

⚠️ `sample-schedule/` の JSON を土台に使わないでください。いまのスキーマから外れています（2026-09-16 に照合）。土台は `grs-skeleton.json` です。

## プロンプト

````text
あなたはスケジュールの読み取りと変換の専門家です。添付したスケジュール（画像・スライド・表）を読み、GRS というガントチャートのツールで開ける「GRS JSON」を 1 つ作ってください。日付だけでなく、色・グラデーション・形状・端のスロープ・横並びも、できるだけ元のスケジュールに合わせてください。

# 添付
- スケジュールの原本: ［ファイル名。複数なら全部］
- grs-skeleton.json: 空の GRS 文書。grs-skeleton.json を土台にする
- grs-document.schema.json: 形の正（JSON Schema 2020-12）。添付があればスキーマに厳密に従う

# 前提
- 基準の年: ［原本に年が書かれていないときの年。例 2026］
- 休日: ［土日休み など。書かなければ grs-skeleton.json のプロジェクトカレンダー（月〜金が稼働）のまま］
- タスクグループの分け方の希望: ［例 原本の左端の見出しをタスクグループにする／担当ごとにタスクグループにする。無ければ原本の見た目どおり］
- 色の合わせ方: ［自由／パレット。書かなければ自由］
  - パレット: 色は {"type": "palette", "name": 名} とし、名は "white" "black" "dimGray"（濃い灰色）"lightGray"（薄い灰色）"red" "blue" "yellow" "green" "orange" "purple" の 10 語から、原本に最も近いものを選ぶ。GRS の中で後から色を選び直せる
  - 自由: 原本の色を {"type": "custom", "light": {"hexColor": "#rrggbb"} } の形で書く（16 進は小文字。明るいテーマの色だけを書く。暗いテーマの色は GRS が計算する）。原本に近くなるが、GRS の色の選び肢には無い色になる

# 作り方
1. grs-skeleton.json を丸ごとコピーし、次の所だけを書き換える。それ以外の値（"$schema"・calendars・grsJsonVersion など）は変えず、"$schema" を GRS が書く先頭の鍵のまま残す。
   - scheduleData.project の name / title / startDate / statusDate
   - scheduleData.highestIssuedUid: 消す（GRS が開くときに文書の uid の最大値を取る）
   - scheduleData.tasks / taskGroupTree / taskGroups
   - 担当が読み取れたときだけ scheduleData.resources / assignments
   - documentSettings.themeHue
   - documentSettings.taskPlacementDirection: "topToBottom" にする
   - documentSettings.scheduleCanvasElements.isAssigneeLabelVisible: 担当が読み取れたときだけ true にする
   - documentStamp の lastEditedBy（{"type": "agent", "name": "ai-conversion"} のままでよい）
2. スキーマの決まり
   - どのオブジェクトも、スキーマの required の鍵をすべて持ち、スキーマに無い鍵を持たない（additionalProperties は false）。
   - 値が無い鍵は書かない。null も、空の配列 [] も書かない。
   - AI は日時を時差のない "YYYY-MM-DDTHH:MM:SS" で書く。原本が日だけを示すとき、AI は start・actualStart・plannedResume・project.startDate に project.defaultStartTime（省略時は 08:00:00）、finish・actualFinish・actualStop・deadline・project.statusDate に project.defaultFinishTime（省略時は 17:00:00）を使う。マイルストーンでは AI は start・actualStart・plannedResume にも終了時刻を使い、start と finish を同じ瞬間にする。project.defaultFinishTime が 00:00:00 のとき、AI はタスクの finish・actualFinish・actualStop を、仕事を含む最後の日の翌日の 00:00:00 と書く。例えば、2027-01-08 まで続くタスクの finish は 2027-01-09T00:00:00 である。finish を 2027-01-08T00:00:00 と書くと、タスクのバーは 2027-01-07 で終わる。マイルストーンのすべての日付、deadline、project.statusDate には、AI は翌日を使わない。例えば、2027-01-08 のマイルストーンの start と finish は 2027-01-08T00:00:00 である。AI はカレンダーの例外の fromDate に 00:00:00、toDate に 23:59:00 を使う。AI は documentStamp だけに "YYYY-MM-DDTHH:MM:SSZ" を使う。
   - 日付は 1984-01-01 から 2149-12-31 の間にする。
3. タスクグループ（scheduleData.taskGroups と scheduleData.taskGroupTree）
   - 原本の見出しの 1 行を 1 つのタスクグループにする。id は小文字の UUID（例 "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c01"）で、文書の中で重ならないようにする。
   - name に見出しの文字を入れる。
   - taskGroupTree が、タスクグループの入れ子と上からの順を持つ。taskGroups のすべての id を、taskGroupTree に {"taskGroupId": "..."} の形でちょうど 1 度ずつ書く。入れ子の見出しは、親の children に子のタスクグループを書く。子の無いタスクグループには children を書かない。
   - taskGroupTree と children には、タスクグループを原本の上からの順に書く。
   - documentSettings.taskGroupDisplaySettings は書かない。静止画からは、人が GRS の中で何を出し何を隠したかを読み取れない。指定が無ければ、何を出すかを GRS が決める。
   - style は {"color": 原本のタスクグループの帯（背景）の色。「色の合わせ方」に従って選ぶ}。ただしタスクグループの色に "black" は使えない。帯に自分の色が無ければ style を書かない。
   - タスクグループは必ず 1 つ以上置く。
4. 横並びを保つ（重要）
   - GRS は 1 つのタスクグループの中のタスクを、開始日の早い順に、重ならない段のうち上から数えて最初の段へ自動で積む（documentSettings.taskPlacementDirection が "topToBottom" のとき。"bottomToTop" なら下から数える）。そのため原本で横一列に並んでいた物が、同じタスクグループの別の物に押されて段が崩れることがある。段の崩れを防ぐため、次のようにする。
   - 原本の見出しの行の中で、タスクまたはマイルストーンが 2 つ以上、同じ高さに横一列に並んでいたら、それを 1 本の並びとする。形状が違ってもよい（バーと ◇ が同じ高さに並んでいれば、まとめて 1 本の並び）。
   - 並び 1 本ごとに、見出しのタスクグループの 1 段下に子のタスクグループ（taskGroupTree の、見出しのタスクグループの children に書くタスクグループ）を作り、並びの物をすべてその子のタスクグループに載せる。子のタスクグループには、その並びの物だけを載せる。
   - 子のタスクグループは、原本で上にある並びから順に children に書く。
   - 子のタスクグループの name は、その並びに載る物を一言で要約した語にする。原本が日本語なら 2 語まで（例「承認」「設計レビュー」）、英語なら 3 語まで（例 "Approvals"、"Design reviews"）。
   - 見出しのタスクグループにその並びしか無いときは、子のタスクグループを作らず、見出しのタスクグループにそのまま載せる。
   - タスクグループの深さ（最上位のタスクグループを 1 と数える）は 3 までにする。深さ 4 以上のタスクグループは、既定の縦の倍率では GRS に描かれない。子のタスクグループが深さ 4 になるときは、子のタスクグループにせず、見出しのタスクグループのすぐ下に同じ深さのタスクグループとして置き、そうしたことを「推定したこと」に書く。
5. タスク（scheduleData.tasks）
   - uid は 1 から振る整数で、重ならないようにする。
   - name は原本のバーや記号に付いた名前。読めないときは近い語を推定し、「推定したこと」に書く。
   - start と finish は予定の開始日と終了日。バーの端が斜めや薄れのときは、その部分も含めた外側の端の日にする。finish を start より前にしない。
   - マイルストーン（◇ ▼ ★ など 1 日の印）は milestone を true にし、start と finish を同じ日にする。それ以外は milestone を書かない。
   - parentTaskUid は、原本に親タスクと子タスク（まとめのバーと子のバー）がはっきり描かれているときだけ親の uid を入れる。無ければ書かない。親が同じタスクは、原本の上からの順に tasks に書く。親タスクと子タスクの関係を循環させない。
   - AI は原本の実績から状態を読み、状態ごとに次のキーだけを実績と中断のために書く。
     - 未着手または実績の記載なしでは、AI は実績と中断のキーをすべて省く。
     - 進行中では、AI は actualStart と actualStop（実績最終日）を書く。
     - 中断中では、AI は actualStart、actualStop、isSuspended（true）を書く。原本に再開予定日があるときだけ、AI は plannedResume も書く。
     - 完了では、AI は actualStart と actualFinish を書く。
   - AI は実績の終わりを actualStart 以後に置く。AI は予実期間比、完了率、deadline、notes を省く。
   - 依存（矢印でタスクどうしがつながっている）は、後のタスクの predecessorLinks に {"predecessorUid": 前のタスクの uid, "type": 1, "linkLag": 0, "lagFormat": 7} を入れる。type は 0 = 終了→終了、1 = 終了→開始、2 = 開始→終了、3 = 開始→開始。linkLag の単位は、lagFormat が何であっても 0.1 分である（lagFormat 7 は、日で表示することだけを言う）。1 日は project.minutesPerDay 分で、無ければ 480 分 —— ラグが無ければ 0、2 日のラグは 2 × 1 日の分数 × 10（project.minutesPerDay が無ければ 2 × 480 × 10）。矢印が入ってこないタスクは predecessorLinks を持たない。
   - どのタスクも grs を持つ。grs はタスクのタスクグループ（7.）、見た目（8.）、端のスロープ（6.）を持つ。
   - タスクでもマイルストーンでも、AI の使用量や料金を画像から推測しない。grs.aiUsageNote は省く。
6. 端のスロープと、薄れていくグラデーション（grs.startSlopeElapsedMinutes / grs.finishSlopeElapsedMinutes）
   - GRS のスロープは、予定のバーの端を斜めにする印である（日付がまだ確かでないことを表す）。開始側だけなら左の辺が斜めの台形、終了側だけなら右の辺が斜めの台形、両方なら平行四辺形になる。
   - 原本のバーの端が斜め、先細り、または色のグラデーションで背景の色や透明へ薄れていくときは、開始側の斜め（薄れ）の横の長さを分で grs.startSlopeElapsedMinutes に、終了側を grs.finishSlopeElapsedMinutes に入れる。1 日は 1440 分で、夜・週末・休日の分も数える（5 日は 7200）。斜めの無い側の鍵は書かない。
   - スロープを付けてよいのは、grs.style.taskShape が四角いバー（"rectangle"）か矢羽根（"chevron"）のタスクだけ。矢印・ダンベル・マイルストーンには付けない。
   - 2 つのスロープは 0 以上の整数で、足して start から finish までの分を超えない（2026-12-07T08:00:00 から 2026-12-09T17:00:00 までのタスクなら 3420 まで）。スロープを付けるタスクは finish を持つ。GRS はこれに反する文書を開かない。
   - 実績のバーにはスロープが無い。実績の斜めや薄れは読み取らない。
7. どのタスクグループに載せるか（grs.taskGroupId）
   - どのタスクも、grs.taskGroupId にちょうど 1 つのタスクグループの id を持つ。タスクグループの中で積む段は書かない（GRS が自動で積む）。原本でそのバーが描かれているタスクグループ（4. で作った子のタスクグループを含む）を選ぶ。
8. 形状と色（grs.style）
   - どのタスクも grs.style を持つ。
   - マイルストーンでないタスクは taskShape を持つ:
     - 四角いバー（端が斜めや薄れのバーを含む）: "rectangle"
     - 矢羽根の形（>===>）: "chevron"
     - 細い線の矢印（--->）: "arrow"
     - 両端に点がある線（*----*）: "dumbbell"
   - マイルストーンは taskShape を持たない。milestoneShape を "circle" / "hexagon" / "pentagon" / "diamond" / "square" / "star" / "triangleUp" / "triangleDown" / "file" / "box" / "floppyDisk" / "cylinder" / "meetingPeople" / "smilingFace" / "beerMug" から最も近いものにする。どれにも当たらない記号でも最も近いものを選び、「合わせきれなかったこと」に書く。マイルストーンは必ず milestoneShape を持つ。milestoneShape の無いマイルストーンを GRS は開かない。
   - fill は {"color": 塗りの色}、stroke は {"color": 輪郭の線の色, "widthPx": 輪郭の太さ}。どちらも原本の色から「色の合わせ方」に従って選ぶ。塗りが無い（輪郭だけの）バーは fill を、輪郭が無いバーは stroke を書かない。fill と stroke を両方とも書かないことはしない。
   - 色のグラデーションは元のスケジュールに合わせる:
     - 背景の色や透明へ薄れていくグラデーションは、濃い側の色を塗りにし、薄れる部分を 6. のスロープで表す。
     - 2 つの色のあいだのグラデーションは、バーの面積の広いほうの色（半々なら中央の色）を塗りにし、「合わせきれなかったこと」に書く。
   - documentSettings.themeHue を、原本で最も多く使われているバーの色に最も近い色相の名にする。「色の合わせ方」がパレットのときは、最も多く使われているバーの色を、パレットの色の代わりに {"type": "theme"} にする。「色の合わせ方」が自由のときは、{"type": "theme"} を、原本にバーの色が無いときだけ使う。名は "blue" "blueGreen" "green" "yellowGreen" "yellow" "orange" "red" "redPurple" "purple" "indigo" の 10 語。テーマの色はテーマの色相で描かれ、実績のバーや印の色もそれに揃う。原本がほぼ無彩色なら themeHue は "blue" のままにする。
   - widthPx は輪郭の太さを、原本の中で比べて 1 〜 10 の整数（px）で選ぶ。細い・中くらい・太いの 3 つに見えるなら 1 ・ 2 ・ 3。違いが見えなければ 1。
   - 1 件の形: {"taskShape": 上の値, "fill": {"color": 色}, "stroke": {"color": 色, "widthPx": 太さ} }（マイルストーンは taskShape の代わりに milestoneShape）
9. 担当（読み取れたときだけ）
   - scheduleData.resources に {"uid": 整数, "name": 担当名, "type": 1, "isCostResource": false}、scheduleData.assignments に {"uid": 整数, "taskUid": uid, "resourceUid": 担当の uid}。uid はタスクと別に 1 から振ってよい。
10. project
   - scheduleData.project の name と title に元のスケジュールの題名、startDate に最も早い予定の開始日、statusDate に原本の「今日」の線の日か基準日（無ければ書かない）を入れる。ただし、原本に実績が 1 つも無いとき、AI は statusDate を書かず、「今日」の線の日を「合わせきれなかったこと」に書く。statusDate があると、GRS は、予定の開始日を過ぎても実績の無いタスクに遅れの印を付ける。
   - documentSettings.themeHue は 8. のとおり。

# 画像を読むときの決まり
- 日付は時間の目盛りから読み、日の単位に丸める。目盛りが月や週だけのときは、バーの端の位置から日を比例で推定する。
- 同じ高さに並んでいるかは、物の縦の中心の位置で判じる。わずかにずれて見えても、原本の意図が 1 列なら 1 列とする。
- 色は、影と光沢を除いた、その物の主な色で判じる。グラデーションは 6. と 8. のとおりに扱う。
- 読み取れない所を作り話で埋めない。推定したものは必ず「推定したこと」に書く。
- 原本が日付や名前をセルや文字として持つファイル（表・スライド・PDF）のときは、日付と名前をセルや文字から読み、色・形状・端のスロープ・横並びをファイルの見た目から読む。
- 原本にあるのに読めない日付や担当の名前と、時間の目盛りに置けないバーは、推定で埋めずに人に尋ね、人の答えを受けてから GRS JSON を作る。原本に担当が無いときは、担当を尋ねない。
- 原本に無い見出し・タスク・依存を足さない（4. で作る子のタスクグループは足してよい）。

# 出力
1. 「推定したこと」の表（列: 対象 / 推定した値 / 根拠）。推定が無ければ「なし」と書く。themeHue の値と、子のタスクグループを作った所（その name）は必ず書く。
2. 「読み取れなかったこと」と「合わせきれなかったこと」（GRS に無い色・形状・2 色のグラデーションなど）の箇条書き。無ければ「なし」。
3. 完成した GRS JSON を 1 つのコードブロックで出す。省略記号（...）を入れず、全体を出す。
4. 出す前に、次を自分で確かめ、確かめた結果を 1 行ずつ書く。
   - tasks・resources・assignments の uid と、taskGroups の id がそれぞれ重ならない
   - taskGroupTree が、taskGroups のすべての id をちょうど 1 度ずつ持ち、ほかの id を持たない
   - どのタスクも grs.taskGroupId と grs.style を持つ
   - predecessorUid、grs.taskGroupId、parentTaskUid、assignments の taskUid / resourceUid がすべて実在する
   - どのタスクグループも name を持つ
   - finish が start より前のタスクが無い。マイルストーンは start と finish が同じで、milestoneShape を持ち、taskShape を持たない
   - スロープを持つタスクは rectangle か chevron で、finish を持ち、2 つのスロープの和が start から finish までの分を超えない
   - 原本で同じ高さに横一列に並んでいた物（形状が違っても）は、その物だけが載る 1 つのタスクグループに入っている（その並びしか無い見出しのタスクグループを除く）。子のタスクグループの name は日本語 2 語まで・英語 3 語まで。タスクグループの深さは 3 まで
   - 色は「色の合わせ方」で許した形だけで、fill と stroke を両方とも書いていないものが無い
   - スキーマに無い鍵を足していない。null と [] を書いていない
````

## 形の例

原本が英語のスケジュールで、見出しのタスクグループ 1 つと、その下の子のタスクグループ 1 つ、タスク 4 つのときの、`scheduleData` の書き換える部分です。

- 「Draft the plan」: 終了側がグラデーションで薄れていくオレンジのバー（完了）。濃い側のオレンジを塗りにし、薄れる 5 日を終了側のスロープ（finishSlopeElapsedMinutes、5 × 1440 = 7200）にした
- 「Plan approved」・「Budget review」・「Budget approved」: 同じ高さに並んだ ◇・灰色のバー・◇。形状は混ざっているが 1 本の並びなので、3 つを 1 つの子のタスクグループに載せ、見出しを "Approvals" とした。見出しのタスクグループには「Draft the plan」もあるので、子のタスクグループを作った

これを `grs-skeleton.json` の `scheduleData` に差し込むと、スキーマに照らして通り（2027-01-02 に GRS JSON 2.0.0 で照合）、GRS で開けます。原本で最も多い色が青なら、`documentSettings.themeHue` は `"blue"` のままです。

```json
{
  "tasks": [
    {
      "uid": 1,
      "name": "Draft the plan",
      "start": "2026-04-06T08:00:00",
      "finish": "2026-04-24T17:00:00",
      "actualStart": "2026-04-06T08:00:00",
      "actualFinish": "2026-04-24T17:00:00",
      "grs": {
        "finishSlopeElapsedMinutes": 7200,
        "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c01",
        "style": {
          "taskShape": "rectangle",
          "fill": {
            "color": {
              "type": "palette",
              "name": "orange"
            }
          },
          "stroke": {
            "color": {
              "type": "palette",
              "name": "dimGray"
            },
            "widthPx": 2
          }
        }
      }
    },
    {
      "uid": 2,
      "name": "Plan approved",
      "start": "2026-04-30T17:00:00",
      "finish": "2026-04-30T17:00:00",
      "milestone": true,
      "predecessorLinks": [
        {
          "predecessorUid": 1,
          "type": 1,
          "linkLag": 0,
          "lagFormat": 7
        }
      ],
      "grs": {
        "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02",
        "style": {
          "milestoneShape": "diamond",
          "fill": {
            "color": {
              "type": "palette",
              "name": "yellow"
            }
          },
          "stroke": {
            "color": {
              "type": "palette",
              "name": "black"
            },
            "widthPx": 1
          }
        }
      }
    },
    {
      "uid": 3,
      "name": "Budget review",
      "start": "2026-05-04T08:00:00",
      "finish": "2026-05-13T17:00:00",
      "grs": {
        "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02",
        "style": {
          "taskShape": "rectangle",
          "fill": {
            "color": {
              "type": "palette",
              "name": "lightGray"
            }
          },
          "stroke": {
            "color": {
              "type": "palette",
              "name": "dimGray"
            },
            "widthPx": 1
          }
        }
      }
    },
    {
      "uid": 4,
      "name": "Budget approved",
      "start": "2026-05-15T17:00:00",
      "finish": "2026-05-15T17:00:00",
      "milestone": true,
      "predecessorLinks": [
        {
          "predecessorUid": 3,
          "type": 1,
          "linkLag": 0,
          "lagFormat": 7
        }
      ],
      "grs": {
        "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02",
        "style": {
          "milestoneShape": "diamond",
          "fill": {
            "color": {
              "type": "palette",
              "name": "yellow"
            }
          },
          "stroke": {
            "color": {
              "type": "palette",
              "name": "black"
            },
            "widthPx": 1
          }
        }
      }
    }
  ],
  "taskGroupTree": [
    {
      "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c01",
      "children": [
        {
          "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02"
        }
      ]
    }
  ],
  "taskGroups": [
    {
      "id": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c01",
      "name": "Planning",
      "style": {
        "color": {
          "type": "palette",
          "name": "lightGray"
        }
      }
    },
    {
      "id": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02",
      "name": "Approvals"
    }
  ]
}
```

## できた JSON を確かめる

GRS で開くのがいちばん確かです。形が合わない文書は、GRS が開きません。

Python が入っていれば、開く前に形だけを確かめることもできます（入っていなければ飛ばしてかまいません）。

1. ダウンロードした `grs-document.schema.json` を、AI が作った JSON（下では `out.json`）と同じフォルダに置きます。
2. Python の `jsonschema` を入れます: `python -m pip install jsonschema`
3. そのフォルダで次を打ちます。`0 errors` と出れば、形は合っています。

```bash
python -c "import json,sys,jsonschema; s=json.load(open('grs-document.schema.json',encoding='utf-8')); d=json.load(open(sys.argv[1],encoding='utf-8')); e=list(jsonschema.Draft202012Validator(s).iter_errors(d)); print(len(e),'errors'); [print(list(x.absolute_path),x.message[:120]) for x in e[:20]]" out.json
```

⚠️ スキーマに通っても、文書の不変条件（タスクグループの深さ、どのタスクもちょうど 1 つのタスクグループに載ること、スロープの長さなど）はスキーマの外にあります。全数は `docs/spec/spec-ch6-7.md` の 6.1 の表 T-220（`IV-` の行）が持ちます。

## 合わせきれないこと

- **横並び**: 形状の外に出た名前のラベルも、タスクグループの中で場所を取る幅に数えられる（`docs/spec/spec-ch4-01.md` の表 T-038 の `OC-1`）。並びの物どうしの間が狭く名前が長いと、子のタスクグループの中でも 2 段に分かれる。
- **深いタスクグループ**: タスクグループの深さ d（d ≥ 2）は、縦の倍率が `0.32 × 1.875^(d − 2)` 以上のときだけ描かれる（表 T-205 の `S-87` / `S-88`）。倍率 1 では深さ 3 まで、深さ 4 は 1.125 以上、深さ 5 は 2.11 以上で、倍率の上限に近い。だからプロンプトは深さを 3 までにしている。
- **グラデーション**: GRS は色のグラデーションを描けない。薄れていくグラデーションは、端を斜めにするスロープで近づける。スロープは本来「日付がまだ確かでない」という印なので、原本の飾りのグラデーションにも、その意味の印が付く。2 色のあいだのグラデーションは 1 色になる。
- **色**: パレットは 10 色で、影と光沢は描けない。
- **名前の置き場と文字の色**: 名前の置き場は GRS が決める。文字の色は文書に持てない。

## 開発者向けの注

アプリを使うだけなら、この節は読まなくてかまいません。

- 形の正は `docs/spec/_source/grs-document.schema.json`（`docs/spec/spec-ch6-7.md` の 6.2）。本書の決まりはそこと、同じファイルの 6.1 の表 T-220（`IV-` の行）、`docs/spec/spec-ch4-13.md` の表 T-052、`docs/spec/spec-ch4-01.md` の表 T-012a のスロープ（`FD-`）と表 T-014 の積み方（`ST-`）、`docs/spec/spec-ch4-03.md` の表 T-017 のパレット（`CL-`）から写した。仕様が変わったら本書・英語版・`grs-skeleton.json` を見直すこと。
- パレットの色の綴り（`dimGray` など）とテーマの色相の名は、ベータ版のスキーマが決めたものに合わせた。ベータ版の形は凍結されている（JDG-3807）ので、アルファ版の鍵（`taskVisuals`・`fadeInDays`・`carry` など）を名指すプロンプトは古い。
- `grs-skeleton.json` は同じ雛形から、スケジュールの中身を空にしタスクグループを 1 つだけ残して作った。ベータ版の文書である（`tools/grs-json-converter/alpha-to-beta.mjs` で書き出した）。⚠️ 生成物ではないので、`npm run gen:check` はずれを見ない。見るのは `.claude/skills/spec-graph-check/check.sh` の検査 75（`check-guide-grs-json.py`）である —— `grs-skeleton.json` と、それに各プロンプトの形の例を差し込んだものをスキーマに照らし、プロンプトがスキーマに無い鍵を名指すか、AI が一から書く `Task` ・ `TaskGroup` の必須の鍵を書き落とすと赤にする。許す値について本文が言うことは読まない。
