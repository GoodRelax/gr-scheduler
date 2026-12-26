# CR-916 —— GRS Relay の再接続を 1 分で決め、繋がり直したら画面とチャットの両方で告げる（ほか、タスクグループパネルの幅の床）

> 状態: ⭐ **仕様を当てた。コードは変えていない。実装は 5 節の 2 つの波が行う**。 —— 2026-12-26（JST）、Projects の Designer のスレッド「GRS Relay の再接続の仕様と言葉を決める」（枝 `claude/project-thread-g27xuq`）。
> 当てる裁定: `JDG-4755`（BGQA83 の問 5）と、BGQA84 の問 1・問 2（持ち主が 2026-12-26 に推奨 a を選んだ。語は案のまま）。
> ⛔ 入れない: BGQA84 の問 3〜5（実績の逆向き・透明の後の色・PR 169 の 3 つの言葉）は、答えの後に別の CR が当てる。
> ⚠️ **PR 169（CR-915）の上に積んだ**: 本 CR は `AG-12` の 1 行・表 T-233・`design-mcp-relay.md` の 5 節に触れ、どれも PR 169 が同じ行を直している（`AG-12` は 1 行の表の行なので、別々に直すと必ずぶつかる）。⇒ 枝は PR 169 の頭 `b88a84c2` から切り、PR 169 の後の頭（`17ff618b`・`809bfea5`）を merge で取り込んだ（履歴は書き換えない）。PR 169 が develop に入るまで、本 PR の差分には PR 169 の差分も見える。取り込む順は PR 169 → 本 PR。
> 新しい ID（2026-12-26 に、PR 169 の頭と開いている PR #142・#158〜#168 の差分で測った。どれも空いていた）: 表 T-233 の `RS-106`・`RS-107`。CR の番号は BOSS-Coordinator が渡した（CR-916）。
> 触ってよいファイル（始めに決めた。ほかは読むだけ）: 本 CR、`docs/spec/spec-ch4-15.md`（`AG-12` だけ）、`docs/spec/spec-ch4-17.md`（`IMPS-1253` だけ）、`docs/spec/_assets/design-mcp-relay.md`、`docs/spec/_source/notice-reasons.json`・`docs/spec/_source/display-words.json`（`RS-90` の場面と `RS-106`・`RS-107`）、`npm run gen:notices`・`noticereasons`・`words` が書き直す生成物（`docs/spec/_assets/tbl-notice-reasons.md`・`src/use-case/advance-screen-session/notice-values.ts`・`src/adapter/screen-renderer/display-words.json`）、`docs/development-records/changelog.md` の末尾の 1 行、原稿の数を読む試験（赤くなったときだけ。8 節）。 Reviewer の指摘 P-2 で、後から次を足した: `docs/spec/_source/agent-api-members.json`（`relayNoteTexts` と、繋ぎ直しの時間を言う 2 文）、その原稿の形 `docs/development-rules/manuscript-schemas/agent-api-members.schema.json`、生成器 `tools/generate_mcp_tool_descriptions.py` と生成物 `src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定・指摘 | 何を決めたか | 本 CR との関係 |
|:---|:---|:---|
| `JDG-4755`（BGQA83 の問 5、持ち主の原文: 「a の方向だが、無限リトライは止める。リトライは15秒間隔4回で終了。 i.e., GRS Relayが再開して、1分後には再接続の有無が決まる。リトライが成功したら、http..... に再接続しました の通知をチャット側で伝える。GRSの画面にも xxx(AIの(セッション)名)がこのGRSに再接続しました 。[OK] を出せるとなおよい。理由: 予期せぬAIからGRSにつなげられるとSecurity的に気持ち悪すぎる。」） | 取次がページの生死を確かめる（案 a）。繋ぎ直しは 15 秒おき 4 回で打ち切る。繋がり直したら、チャットと画面の両方で告げる | `AG-12` の ② ③、`design-mcp-relay.md` の 3.1・3.2・5、表 T-233 の `RS-90`・`RS-106` |
| BGQA84 の問 1（a、2026-12-26 05:20 JST） | 再接続の知らせの言葉と、名が無いときの言い方 | `RS-106` の語、`design-mcp-relay.md` の 3.1 の注の文 |
| BGQA84 の問 2（a、2026-12-26 05:20 JST） | 起動時に人が押さずに繋がったときも名を告げる | `RS-107`、`AG-12` の ② |
| PR 167 の Verifier の指摘 F1 | パネルを最も狭くすると、頭の折りたたみ込んだ数が左の端で切れる | `IMPS-1253`（BGQA84 の「決まったこと」に入れた） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `FR-065`・`FR-150`（人が Agent API を AI に開く同意と、取次）—— 人が押さずに繋がる 2 つの場面（切れた後の繋ぎ直し、起動時の自動の接続）で、どの AI が繋がったかを画面に出す。持ち主の理由（予期しない AI に繋がるのは気持ち悪い）に応える。
- `GL-006`（マニュアルを読まずに使える）—— ブラウザーが閉じる知らせも無しに消えた後でも、人は取次を起動し直さずに繋ぎ直せる（DFC-3342）。
- `FR-004`・`FR-039` —— 最も狭いパネルでも、頭の数が切れない。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の **R1b**（文の決まり・仕様の重複・食い違い）と **R1** の検証可能性、規則 02 の 1 節の 2（`impact.py` と `induced.py`、2 節に結果）、規則 02 の 3.5、規則 07 の R2（OKPN・OMPV）。

出たこと（MCP で取次が知れる名）: MCP の `initialize` の `clientInfo` は、名（`name`、必須）・題（`title`）・版・説明・サイトだけを持つ（MCP の 2025-11-25 版の `schema.ts` の `Implementation`）。チャットやセッションの名は無い。⇒ 画面に出す名は、刻印の書き手の名（`ED-2`）と同じ `clientInfo.name` にした。セッションの名を出すとは書かない。

出たこと（チャットへ告げる道）: 取次は人のチャットへ直に書けない。MCP の記録の知らせ（`notifications/message`）は、AI のアプリが人に見せるとは限らない。⇒ 次に答える道具の答えに英語の注を 1 度だけ添え、AI が人に告げる形にした（今の `readSchema` の `note` と同じ形）。AI が道具を呼ばない間は届かないことを、仕様に ⚠️ で書いた。

出たこと（今の繋ぎ直しは無限ではない）: 今のページは 1・2・4・8 秒の 4 回（約 15 秒）で打ち切る（`design-mcp-relay.md` の 5、`agent-api-values.ts` の `RELAY_RETRY_DELAYS_MS`）。持ち主の 15 秒おき 4 回では、自動で繋がりうる時間が約 15 秒から約 60 秒へ延びる。⇒ 持ち主の答えのとおり 15 秒おき 4 回にし、延びた分は「繋がったら必ず告げる」で人が気づける形にした。BGQA84 の「決まったこと」に正直に書いた。

出たこと（生死の確かめ方と、2 つ目のタブ）: 定期の確かめだけでは、電源やブラウザーが落ちた後に開き直したページは、取次が古いページを外すまで（最長 45 秒）断られ、初めの接続を断られたページは繋ぎ直さない（`RS-104`）ので、人が押し直すまで繋がらない。⇒ 鍵と版の合う 2 つ目の接続が来たときにも、取次がすぐ古いページに問い合わせ、5 秒のうちに答えが無ければ外して受ける形を足した。2 つのタブのときは 1 つ目のタブが答えるので、今どおり断る（`AG-12` の ③ を保つ）。問い合わせは WebSocket の ping の枠にした —— ブラウザーが自分で答えるので、ページと取次の間の文に新しい名が要らない。

出たこと（予期しない AI が繋がる道）: 15 秒 4 回の形で狭まらない道が 2 つ残る —— 起動時に Agent API が有効に戻り、鍵の入ったアドレスで開いたとき（BGQA84 の問 2 で `RS-107` を足した）と、1 つの取次を同じ AI のアプリの別のチャットが使うとき（`GRS` の側では防げない）。BGQA84 に表で書いた。

出たこと（名の無い呼び手の語）: 名を差し込む語は、`{name}` に名の無い呼び手の語（ja「AI」、en「An AI」）を差し込めば、名のあるときと同じ文で読める。⇒ 表 T-233 の行を 1 つにし、名の無い語は辞書の語として波 A が足す（5 節）。

出たこと（パネルの幅の床）: `IMPS-1253` の床は、タスクグループの並びの 4 列だけから決めていて、頭の並び（`HF-10`）と数（`HF-12`）を数えていない。⇒ 床を、今の幅と頭の並びが要る幅の大きい方にした。数の字の幅は、数が取りうる最大（文書のタスクグループの数）で測る —— 折りたたむたびに床が動くと、押すたびにパネルの幅が変わり、`HF-10` の「倍率も表示位置も動かさない」の趣旨に反する。入口の数は書かず `HF-10` を指した（PR 163 が 5 → 7 に増やす）。

出たこと（OKPN・OMPV、規則 07 の R2）: `relayPageAdmitted` に足す `callerName` は、取次が呼び出しの文に今も載せる同じ名の鍵（`mcp-relay-server.ts`・`agent-api-relay-link.ts`）と同じ値・同じ意味（`ED-2` の呼び手の名）であり、新しい名を作らない。表 T-233 の `RS-106` は「繋いでいた接続が切れた後、繋ぎ直しで繋がった」、`RS-107` は「起動時に有効に戻したページの初めの試みが繋がった」で、1 行に 1 つの場面である。`RS-90`（どれも繋がらなかった）・`RS-104`（初めの接続を断られた）とは場面が重ならない。

出たこと（文の決まり、規則 07）: 足した文は主語（`GRS`・取次・ページ・人・持ち主）と動詞を持ち、代名詞を使わない。受け身は使っていない。

出たこと（外に出る名と文）: 新しい画面の語は `RS-106`・`RS-107` の文と次にすること（BGQA84 の問 1・問 2 で持ち主が選んだ a のまま）、AI が読む注の文（同問 1）である。外に出る文なので、Opus 5.5 high の確かめが要る。`GRS JSON`・Agent API・MCP の道具の名は変わらない。

出たこと（AI が読む文の置き場と、古い時間の文、Reviewer の指摘 P-2）: 注の文は、取次が自分で出す文の前例（`relayRefusalTexts`）どおり `agent-api-members.json` の `relayNoteTexts` に置き、生成器が `mcp-tool-descriptions.json` の `relayNotes` へ刷る。設計書は原稿を指すだけにした。あわせて、AI が読む 2 文が古い繋ぎ直しの時間（約 15 秒）を言っていたので、1 分に直した —— 拒否 `pageNotConnected` の文（「retries for about 15 s」→「retries for up to 1 minute」、「after 1 minute」を足した）と、初期化の案内（「15 s after a tool answered pageNotConnected」→「1 minute after …」）。どちらも `JDG-4755` の 1 分から導いた直しで、外に出る文なので Opus 5.5 high の確かめが要る。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **生死の確かめは WebSocket の ping の枠で、15 秒ごと・2 回続けて答えが無ければ外す。2 つ目の接続が来たときは、すぐ問い合わせて 5 秒待つ。** 3 つの数は測っていない（`design-mcp-relay.md` の 5 に ⚠️）。実装の波が、省電力の待機から戻ったときとブラウザーを強制終了したときに測る。
2. ⭐ **ping はブラウザーが答えるので、スクリプトが止まった（固まった）タブは生きているとみなす。** そのタブへの呼び出しは、今の締め切りで拒否になる。
3. ⭐ **チャットへの注は、取次が同じ起動の中で 2 度目以後にページを受け入れたときに 1 度だけ添える。** 取次は、前と同じページか、人が開き直した別のページかを見分けない。
4. ⭐ **`RS-106`・`RS-107` の作法は `NT-5`（人が [OK] か × で消すまで出す）、印は表 T-747 の `NK-2`（⚠️）。** `RS-90` と同じ作法である。
5. ⭐ **初めの接続を断られたページ（`RS-104`）は、今どおり繋ぎ直さない。** 繋ぎ直すと、1 つ目のタブを閉じた瞬間に 2 つ目のタブが黙って繋がり、持ち主の理由に反する。
6. ⭐ **パネルの幅の床に頭の並びを足し、数の字の幅は数が取りうる最大で測る**（PR 167 の F1）。
7. ⭐ **`RS-107` の次にすること（en）は「If you did not expect the connection, …」にした**（Reviewer の指摘 P-3）。BGQA84 の問 2 は「次にすることは問 1 と同じ」と言い、問 1 の en は「the reconnection」である。起動時の場面は繋ぎ直しではないので、名詞だけを場面に合わせた。ja は問 1 と同じ文のままである。持ち主が字のとおりを望めば、1 語を戻す。
8. ⭐ **繋ぎ直しが続けて起きても、`RS-106` を積まずに 1 枚の件数を増やす**（Reviewer の指摘 P-4、`NT-3` の数え方）。人は繋がり直した回数を読める。
9. ⭐ **AI が読む 2 文の時間を 1 分に直した**（② の「AI が読む文の置き場と、古い時間の文」）。

#### PR 173（実装）の問いに答えて決めたこと（2026-12-26）

10. ⭐ **`pageReconnectedNote` を 表 T-064 の `PI-40` に足した**（検査 26b）。`McpToolTranslator` が注の文を刷り、`McpRelayServer` が答えに添える —— 拒否の値の `relayRefusalResult` と同じ渡り方である。
11. ⭐ **`mcp-relay-server.ts` から、RFC 6455 の WebSocket の扱いを新しいユニット `web-socket-link.ts`（表 T-075 の `UF-257`、`non-pure`）へ出す**（検査 100、基準線 1,046 行は上げない）。持つ物は、フレームの読み書き・ping・ping の後に相手から何か届いたかの数え・閉じるコードである。どのページを持つか・ping を何回外したら放すか・2 本目を受けるか・昇格の手順（origin と鍵を見る）は `mcp-relay-server.ts` に残る。名は既にある型の名 `WebSocketLink` に合わせ、実装のスレッドと合意した（同スレッドが「挙がった関数は `RelayState` も記録も読まない」と確かめた）。表 T-063 の `UT-19` と `UF-187` の責務も合わせて直した。
12. ⭐ **床に要る文書のタスクグループの数は、保存した設定から描く設定を作る `ScreenRegions`（表 T-075 の `UF-58`）が入力として受ける。描く設定を作るどの入口も、同じ数を渡す**（`IMPS-1253`）。外側の層が内側へ数を 1 つ渡すだけなので、層の向きに逆らわない。数の字の幅は、`IMPS-1967` と同じ式（`S-652`・`S-653`）の概算で、ブラウザーで測らない —— 床は描く前に要り、画面とエクスポートで同じ値でなければならない。頭の数の字の大きさを `S-138` の 0.75 倍（12px）に定め、閲覧者の文字サイズに追随させない。理由: 床は描く前に数の字の幅を知る必要があり、ブラウザーの文字サイズに追随すると、画面とエクスポートで同じ床を出すために、外側の層がブラウザーの基の字の大きさも読んで渡すことになり、「どの入口でも同じ値を渡す」の負担が倍になる。前例として、入口の箱 `S-138` は「閲覧者の文字サイズに追随させない」と定め、タスクグループの名（`S-36`）も px で描いている。既定の設定では見た目が変わらない（出荷ビルドはブラウザーの既定 16px の 0.75em で描いていた）。⚠️ **ブラウザーの既定の文字サイズを上げている人には、頭の数が前より小さく出る**（例: 既定を 20px にしている人には前は 15px で出ていたが、12px になる）。大きくしたい人は、ブラウザーの表示倍率（`Ctrl` ＋ `+`）で変える —— 12px も一緒に大きくなる（再レビューの 5 番の指摘）。
13. ⭐ **実装が足した状態機械の 1 マス（`relinked` × `relayLinkAdmitted` に `raiseNotice` `RS-106`）と、名の無い呼び手の語（`defaultNames` の `caller`、ja「AI」・en「An AI」）は、本 CR の `AG-12` の ② と BGQA84 の問 1 の答え（a）に合う。** `RS-107` は状態機械ではなくシェルが告げる —— 繋がりの状態機械は、`Agent API` が起動時に有効に戻ったかを知らない。`RS-102`・`RS-103` と同じ置き方である。
14. ⭐ **立てた `RS-106`・`RS-107` の `{name}` は、立てたときの名のまま保ち、別の名で繋ぎ直せたら新しい 1 枚を立てる**（`AG-12` の ②、PR 173 の問い 4）。実装の「ページに名を 1 つ持ち、新しい名で書き換える」は、立っている 1 枚の名を後から変えるので、人がどの AI が繋がったかを読み違える。名は立てた知らせが持つ。
15. ⭐ **通知の機械（表 T-286）に呼び手の名の置き場を足した**（実装のスレッドの頼み、2026-12-26）。出来事 `noticeRaised` と `noticeDismissPressed` が `callerName`（無いこともある。`RS-106`・`RS-107` だけが持つ）を運び、立っている 1 枚（`standing`）も立てたときの名を持つ。守り `isSameReasonStanding` は「語を借りる行と呼び手の名の組が同じ 1 枚が立っている」になり、ガードの言葉の関数 `wordsRow`・`wordsRowsOf` を `standingKey`・`standingKeysOf` に替えた。名の無い知らせは、組の名が `null` なので今と同じ動きである。押して消すときは、理由と名の組が 1 枚を決める。`NT-3`（表 T-037）の文は直していない —— 直すと語との読み合わせ（検査 37）の基準線が動くので、例外は `AG-12` の ② が持つ。生成した型（`notice-values.ts`）と、ガードの言葉を試験の側で評価する本体は、実装の波（PR 173）が刷り直す。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
|:---|:---|:---|:---|
| 1 | 繋ぎ直しを 15 秒おき 4 回にし、4 回のほかに試みない | `AG-12` の ② | `docs/spec/spec-ch4-15.md`、`docs/spec/_assets/design-mcp-relay.md` の 5 |
| 2 | 繋ぎ直せたら、画面で `RS-106`（名を差し込む）を告げる | `AG-12` の ②、表 T-233 の `RS-106`・`RS-90` の場面 | `spec-ch4-15.md`、`_source/notice-reasons.json`・`_source/display-words.json` |
| 3 | 取次が、繋がり直したことを次の道具の答えの注で AI に渡す | `AG-12` の ② | `spec-ch4-15.md`、`design-mcp-relay.md` の 3.1 |
| 4 | 取次が、受け入れの文で呼び手の名を運ぶ | `AG-12` の ②、`ED-2` | `design-mcp-relay.md` の 3.2 |
| 5 | 起動時に押さずに繋がったら、`RS-107` を告げる | `AG-12` の ②、表 T-233 の `RS-107` | `spec-ch4-15.md`、`_source/notice-reasons.json`・`_source/display-words.json` |
| 6 | 取次が、繋がっているページの生死を確かめ、答えの無いページを外す | `AG-12` の ③ | `spec-ch4-15.md`、`design-mcp-relay.md` の 5 |
| 7 | パネルの幅の床に、頭の並びと数を足す | `IMPS-1253` | `docs/spec/spec-ch4-17.md` |
| 8 | AI が読む注の文を原稿に置き、生成器で取次へ刷る。AI が読む 2 文の繋ぎ直しの時間を 1 分にする | `AG-12` の ②、表 T-107 の原稿 | `docs/spec/_source/agent-api-members.json`、`tools/generate_mcp_tool_descriptions.py` |
| 9 | 注を刷る `pageReconnectedNote` を公開インターフェースに足す | 表 T-064 の `PI-40` | `docs/spec/_source/published-entries.json` |
| 10 | WebSocket の扱いを新しいユニットへ出す | 表 T-075 の `UF-257`・`UF-187`、表 T-063 の `UT-19` | `docs/spec/spec-ch5-01.md` |
| 11 | 床に渡す数の道と、数の字の幅の数え方と、頭の数の字の大きさを決める | `IMPS-1253` | `docs/spec/spec-ch4-17.md` |
| 12 | 立てた知らせの名を、立てたときの名のまま保つ | `AG-12` の ②、表 T-286 の `noticeRaised`・`noticeDismissPressed`・`standing`・`isSameReasonStanding` | `docs/spec/spec-ch4-15.md`、`docs/spec/_source/state-machines.json` |

### 1.1 EARS の文（要約）

- `AG-12` の ②: 繋ぎ直せたとき、`GRS` は、表 T-233 の `RS-106` を、`{name}` に `relayPageAdmitted` の `callerName` を差し込んで告げること。`GRS` は、繋ぎ直しの試みを 4 回とし、試みの前の間をどれも 15 秒とすること。`GRS` は、4 回の試みのほかに、繋ぎ直しを試みないこと。
- `AG-12` の ②: もし取次が、同じ起動の中で前にページを受け入れたことがあり、もう一度ページを受け入れた場合、`GRS` は、取次で、次に答える道具の答えに、ページが取次に繋がり直したことを人に告げるよう求める英語の注を 1 度だけ添えること。
- `AG-12` の ②: もし起動時に `Agent API` を有効に戻したページの初めの試みを取次が受け入れた場合、`GRS` は、表 T-233 の `RS-107` を告げること。
- `AG-12` の ③: もし鍵と版の合う 2 つ目の接続が来た場合、`GRS` は、取次で、繋がっているページの生死を確かめてから決めること。もし繋がっているページが決めた長さのうちに答えない場合、`GRS` は、取次で、繋がっているページを外し、2 つ目の接続を受け入れること。`GRS` は、取次で、繋がっているページの生死を決めた間隔で確かめ、続けて答えが無ければ、繋がっているページを外すこと。
- `IMPS-1253`: `GRS` は、床を、今の幅と、パネルの頭の並びが要る幅の、大きい方とすること。`GRS` は、数の字の幅を、数を文書のタスクグループの数としたときの字の幅とすること。
- `IMPS-1253`: `GRS` は、数の字の幅を、`IMPS-1967` と同じ式の概算で求め、ブラウザーで測った幅を使わないこと。`GRS` は、床を、描く設定を作るときに文書のタスクグループの数を入力として受けて求め、描く設定を作るどの入口でも同じ数を渡すこと。
- `AG-12` の ②: `GRS` は、立てた `RS-106` と `RS-107` の `{name}` を、立てたときの名のまま保つこと。もし別の `{name}` の `RS-106` が立っている間に繋ぎ直せた場合、`GRS` は、新しい 1 枚を立てること。

### 1.2 場面（Gherkin、実装の波の試験の元。`08-10-test.md` には足していない —— 番号は PR 163 の `SCN-168`〜`SCN-172` の後に試験の波が取る）

```gherkin
Feature: GRS Relay の再接続を 1 分で決め、両側で告げる（BGQA83 の問 5）
  Scenario: 切れた後の繋ぎ直しで繋がる
    Given ページが GRS Relay に繋がっていて、GRS Relay は MCP の初期化で名 "claude-ai" を受けている
    When ページと GRS Relay の接続が切れる
    Then ページは、15 秒後に 1 回目の繋ぎ直しを試みる
    When GRS Relay が繋ぎ直しの試みを受け入れる
    Then GRS は、「claude-ai がこの GRS に再接続しました」を ⚠️ の印で告げ、人が OK を押すまで出したままにする
    And GRS は、RS-90 を告げない
    When AI が次に readPageUrl を呼ぶ
    Then GRS Relay は、答えに "GRS reconnected to http://127.0.0.1:<口>/." を含む英語の注を 1 つ添え、注に鍵を書かない
    When AI がもう一度 readPageUrl を呼ぶ
    Then GRS Relay は、注を添えない

  Scenario: 4 回とも繋がらない
    Given ページが GRS Relay に繋がっている
    When ページと GRS Relay の接続が切れ、GRS Relay が止まったままになる
    Then ページは、切れてから 15 秒・30 秒・45 秒・60 秒に繋ぎ直しを試み、60 秒の試みの後に RS-90 を告げる
    And ページは、5 回目の繋ぎ直しを試みない

  Scenario: ブラウザーが黙って消えた後に開き直したページが繋がる（DFC-3342）
    Given ページ A が GRS Relay に繋がっていて、ページ A のブラウザーが閉じる知らせも無しに消えた
    When 人が同じアドレスをページ B で開き、「Agent API」を押す
    Then GRS Relay は、ページ A に ping を送り、5 秒のうちに答えが無いので、ページ A を外してページ B を受け入れる

  Scenario: 2 つ目のタブは今どおり断る
    Given タブ 1 が GRS Relay に繋がっている
    When 人がタブ 2 で「Agent API」を押す
    Then GRS Relay は、タブ 1 に ping を送り、タブ 1 のブラウザーが答えるので、タブ 2 を断る
    And タブ 2 は RS-104 を告げ、繋ぎ直しを試みない

  Scenario: 起動時に押さずに繋がる（BGQA84 の問 2）
    Given このブラウザーで前に Agent API を有効にした
    When 人が、動いている GRS Relay のアドレスを履歴から開く
    Then GRS は、RS-105 を告げる
    And GRS Relay が初めの試みを受け入れると、GRS は、「claude-ai がこの GRS に接続しました」を告げる

Feature: タスクグループパネルの幅の床（PR 167 の F1）
  Scenario: 最も狭いパネルでも頭の数が切れない
    Given 文書に 120 個のタスクグループがある
    When 人が、パネルの境界を左の端までドラッグし、すべて折りたたむを押す
    Then GRS は、頭の数「▾ 120」の左の端を、パネルの左の端より内に描く

  Scenario: 画面とエクスポートで床が同じ
    Given 文書に 120 個のタスクグループがあり、パネルを最も狭くした
    When 人が、画面を見てから、画像をエクスポートする
    Then 画面のパネルの幅と、エクスポートした絵のパネルの幅は等しい

Feature: 立てた知らせの名（PR 173 の問い 4）
  Scenario: 別の名で繋ぎ直しても、前の 1 枚の名は変わらない
    Given 「claude-ai がこの GRS に再接続しました」が立っている
    When 取次が別の呼び手「other-ai」で動き直し、ページが繋ぎ直せる
    Then GRS は、「claude-ai がこの GRS に再接続しました」を残したまま、「other-ai がこの GRS に再接続しました」を立てる
```

## 2. 影響（`impact.py` と `induced.py` で測った。2026-12-26、PR 169 の頭 `b88a84c2`）

```
誘導部分グラフ（AG-12 RS-90 RS-104 RS-105 IMPS-1253 HF-10 HF-12 ED-2 AV-23 NT-5 S-79）:
  種 10 / 11 が仕様の対象（IMPS-1253 はグラフの対象ではない）、種の間の辺 12、閉路 2
  大きさ 4 : AG-12 AV-23 RS-104 RS-90 → AG-12 と RS-90 を 1 回の書き込みで書いた。AV-23・RS-104 は読んだだけ
  大きさ 2 : HF-10 HF-12             → どちらも書いていない（IMPS-1253 が指すだけ）
```

書く前の `impact.py`（指す要求 / 参照）: `AG-12` 4/126、`RS-90` 1/8、`RS-104` 1/4、`HF-10` 3/29、`ED-2` 2/6（`IMPS-1253` はグラフの対象ではない）。書いた後の数は 8 節。

- 裁かれた行との突き合わせ: `JDG-4755`・`JDG-4756`（RS-104）・`JDG-4757`（RS-105）・`JDG-4758`（印）を `rulings.md` と CR-915 で読んだ。本 CR の文はどれとも食い違わない。
- 外部契約: `GRS JSON` のスキーマ・Agent API の名・MCP の道具の名と入力は変わらない。拒否 `pageNotConnected` の文と、初期化の案内の 1 文が、繋ぎ直しの時間を 1 分と言うように変わる（② の P-2 の段）。道具の答えに、繋がり直した後の 1 度だけ英語の注（text の中身 1 つ）が増える。取次とページの間の `relayPageAdmitted` に、今も呼び出しが運ぶ `callerName` の鍵が増える。
- 画面の語: `RS-106`・`RS-107` の 2 つの項が増える。

## 3. 変えない範囲

| 対象 | 理由 |
|:---|:---|
| `RS-104` の場面と語、初めの接続を断られたときに繋ぎ直さないこと | ③ の 5 |
| `AV-23`・`AV-24`（`readPageUrl`・`AM-37` の答えの鍵） | 注は text の中身で添え、鍵を足さない |
| 表 T-296 の `agentApiRelayLinkStateMachine` の升 | 升と読むコードを同じ巡で当てる（規則 02 の 3.5）ので、波 B が `relinked` の升に `RS-106` を足す。原稿だけを先に変えると `cr-767-wave-3-generated-judgments` が赤になる |
| `HF-10`・`HF-12`・`S-79`・`S-313` | 指すだけ |
| `08-10-test.md` | 1.2 の注 |

## 4. 数（予測）

- 行 +2（`RS-106`・`RS-107`）、表 +0、図 +0、UID +0、接頭辞 +0。書き換える行 3（`AG-12`・`RS-90`・`IMPS-1253`）。
- 実測は 8 節。

## 5. 実装の分け方の案（ファイルが重ならない 2 つの波）

| 波 | 中身 | 触るファイル（見込み。`grep` で測った 2026-12-26） | 待つもの |
|:---|:---|:---|:---|
| A 取次 | ① 繋がっているページへ ping の枠を送り、pong かほかの枠で生死を見る（15 秒・2 回）② 鍵と版の合う 2 つ目の接続で ping を送り、5 秒で決める ③ `relayPageAdmitted` に `callerName` ④ 繋がり直しの注（生成物 `mcp-tool-descriptions.json` の `relayNotes.pageReconnected` を読む）を、次の道具の答えに 1 度だけ添える | `src/framework/mcp-relay-server/mcp-relay-server.ts`・`page-admission.ts`、`src/adapter/mcp-tool-translator/mcp-tool-translator.ts`（注の文を置くなら） | 無い |
| B ページ | ① 繋ぎ直しの間を 15 秒 × 4 に ② `relinked` で `RS-106` を、起動時に有効に戻したページの初めの受け入れで `RS-107` を告げる（状態機械の升と同じコミット）③ `relayPageAdmitted` の `callerName` を読み、無ければ名の無い呼び手の語を差し込む（辞書に語を足す: ja「AI」、en「An AI」）④ `IMPS-1253` の床に頭の並びを足す | `src/use-case/advance-screen-session/agent-api-values.ts`、`docs/spec/_source/state-machines.json` と生成物、`src/framework/single-html-shell/agent-api-relay-link.ts`、通知の値を組む所、`docs/spec/_source/display-words.json`（名の無い語だけ）、パネルの床を数える所（`IMPS-1253` を引く所） | PR 169 が develop に入った後 |

- 2 つの波が同じファイルに触れるのは無い。
- 試験: 1.2 の場面を、波ごとに仕様だけを読む試験にする。15 秒・2 回・5 秒の実測は波 A が `design-mcp-relay.md` の 5 の ⚠️ を書き換える CR で残す。

## 6. 開いている PR と重なる所

| ファイル | 本 CR が触れた所 | 重なる PR |
|:---|:---|:---|
| `spec-ch4-15.md` の `AG-12` | ② に 9 文、③ に 4 文 | PR 169 が ② の 1 文を直した（本枝は PR 169 の上） |
| `_source/notice-reasons.json`・`_source/display-words.json`・生成物 | `RS-90` の場面、`RS-106`・`RS-107` の 2 項 | PR 169 が `RS-104`・`RS-105` を足した（本枝は PR 169 の上） |
| `design-mcp-relay.md` | 3.1 の末尾、3.2 の受け入れの文、5 の繋ぎ直しと生死 | PR 169 が 5 の `RS-104` の 1 文を直した（本枝は PR 169 の上） |
| `spec-ch4-17.md` の `IMPS-1253` | 床の 4 文 | 無い |
| `changelog.md` | 末尾に 1 行 | PR 163・PR 166・PR 169 も末尾に 1 行 |

## 7. 持ち主に問うこと

無い。本 CR の言葉は BGQA84 の問 1・問 2 で決まった（どちらも a）。BGQA84 の問 3〜5 は本 CR の外。

## 8. 検査の結果（実測）

すべて PR 169 の頭 `b88a84c2` の上で、2026-12-26（JST）に測った。

- 新しい行 ID: `RS-106`・`RS-107` の 2 —— 予測どおり。書き換えた行 3（`AG-12`・`RS-90`・`IMPS-1253`）。
- 検査 5〜10 の数: 前 `tables=407  figures=33  rows=3699  uids=238`、後 `tables=407  figures=33  rows=3701  uids=238`。
- `npm run gen:check`: exit 0（生成物は `gen:notices`・`noticereasons`・`words`・`gen:prefixes`・`gen:relations`・`gen:tests` で刷り直した。`gen:relations` の図の段は、クラウドに `draw.py` が無いので止まる —— 本 CR は図に触れない）。
- `npm run typecheck`: exit 0。`npm run build`: exit 0（`dist/` は commit しない）。
- `npx vitest run`（全体）: `Test Files  3 failed | 839 passed (842)` / `Tests  7 failed | 64858 passed | 53 expected fail | 24 skipped | 10 todo (64952)`。
  - 赤の 3 ファイルは原稿を読む試験だけ: 表 T-233 の行の数（92 → 94）と辞書の項の数（87 → 89）、`RS-90`・`RS-106`・`RS-107` の場面と語の指紋、設計書の 5 の繋ぎ直しの間の字（「1 秒・2 秒・4 秒・8 秒」→「15 秒・15 秒・15 秒・15 秒」、`JDG-4755` で文が変わった）。場面と語は読み合わせてから指紋を書いた。コードの間（`WAITS_MS`）を確かめる試験は、コードを変えていないので緑のまま —— 波 B がコードと試験を一緒に直す。
  - 3 ファイルだけを走らせ直した: `Test Files  3 passed (3)` / `Tests  142 passed (142)`。試験を消した・飛ばした・弱めた所は無い。
- `spec-graph-check`（`bash .claude/skills/spec-graph-check/check.sh`、msedge の場所に Chromium を置いて）: 前 `red: 37 66 71 85 97`、後 `red: 37 66 85 97`。
  - 37・66・85・97 は PR 169 の頭で既に赤（CR-915 の 8 節と同じ）。37 は表 T-037 の `NT-4`・`NT-5` の指紋、66 は CR-915 の `display-words.json` の性能の待ち、85 は `grsApp`・`grsRelay` の版、97 は作りの無い行 399。どれも Integrator が基準線と版で閉じる。本 CR は 85 の入力（生成物）を足すが、版の bump は Integrator。
  - 前の 71 は、検査を走らせている間に本 CR の編集が入ったためで、`gen:tests` の後に消えた。
  - 途中で出て直した赤: 55（試験の注釈の密度 319 → 320 bp —— 足した注釈を前の行にまとめた）。
- **Reviewer の指摘を当てた後（PR 169 の `809bfea5` を取り込んだ上、2026-12-26）**:
  - `npx vitest run`（全体）: `Test Files  842 passed (842)` / `Tests  64865 passed | 53 expected fail | 24 skipped | 10 todo (64952)`。
  - `npm run typecheck`: exit 0。`npm run gen:check`: `machines:check` の 1 段だけが赤（`fig-sm-agentApiEnablingStateMachine.svg is stale` —— PR 169 の頭だけでも赤、draw.io が要る）。`&&` で止まるので、残りの段を 1 つずつ走らせた: 赤 0。
  - `spec-graph-check`: `red: 27 37 66 85 97`、`tables=408  figures=33  rows=3709  uids=238`。どれも PR 169 の頭で同じく赤（27 は上の図）。
- 個人情報の点検（`python tools/privacy_count.py --staged`）: commit の前に走らせ、PR の本文に数を書く。

- **PR 173 の問いに答え、PR 169 の `a9f40029` を取り込んだ後（head `9cf3cf0b` の後の直し、2026-12-26）**:
  - `spec-graph-check`: `red: 5-10 18 24 26b 27 37 60 66 69 85 97`（`ED-2` の表の誤りは直した後に 5-10 が消える）、`tables=408  figures=33  rows=3717  uids=238`。
  - ⚠️ **PR 169 の頭に無い赤が 6 つある。どれも、仕様が実装より先にあるためで、PR 173（実装）が入れば消える見込みである**（再レビューの 3 番の指摘）:
    - 18 と `tree:check`: 表 T-075 の `web-socket-link.ts`（`UF-257`）が `src/` にまだ無い。
    - 24: `W5-framework.md` に `web-socket-link.ts` の行がまだ無い（PR 173 が足す）。
    - 26b: 表 T-064 の `PI-40` の `pageReconnectedNote` を、`mcp-tool-translator.ts` がまだ export しない。
    - 60・69 と `machines:types:check`: 表 T-286 の原稿を変えたが、生成した `notice-values.ts` を commit していない（刷り直すと実装の側の型が合わず、型検査が赤になる）。生成の囲いの証しが崩れるので、60（関数の大きさ）と 69（書き写し）が生成した関数まで数える。PR 169 の頭では 60・69 は緑だった（同じ `src/` で測った）。
    - 単体試験の 3 ファイル（CI の `build-and-test` で `Test Files 3 failed | 845 passed (848)`）: 表 T-286 のガードの言葉を試験の側で評価する `state-machine-notices.contract.test.ts` と `cr-767-wave-3-generated-judgments.contract.test.ts` が、新しい関数 `standingKey` の本体をまだ持たない。`units.contract.test.ts` は、表 T-075 の `UF-257` の `web-socket-link.ts` が `src/` にまだ無いので赤である。
  - 残る 27・37・66・85・97 は PR 169 の頭でも赤である。
  - `npm run typecheck`: exit 0。触った仕様を読む試験: `Test Files 27 passed`・`Tests 1087 passed`（表 T-286 を変える前）。

## 9. 再現

```
git fetch origin claude/project-thread-g27xuq
git checkout claude/project-thread-g27xuq
npm run gen:check
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python3 .claude/skills/spec-graph-check/induced.py AG-12 RS-90 RS-104 RS-105 IMPS-1253 HF-10 HF-12 ED-2 AV-23 NT-5 S-79
```

## 10. 台帳への文案（Integrator が書き写す）

⛔ **Integrator への頼み: 本 PR（PR 170）と実装の PR 173 を、同じ取り込みで develop に入れてください。** PR 173 は本 PR の枝へ向いているので、PR 173 を本 PR の枝へ入れた後に、本 PR を develop へ入れる。**GT-2 は両方が入った後で走らせてください。** 本 PR だけでは、8 節の 6 つの赤（18・24・26b・60・69 と単体試験 3 ファイル）が残り、GT-2 が赤になる（再レビューの 3 番の指摘。行は PR 173 へ移さない）。


`docs/development-records/rulings.md` の `JDG-4755` の状態の欄:

> 適用済（仕様）—— CR-916。言葉は BGQA84 の問 1・問 2 の a。コードは CR-916 の 5 節の波 A・B

`docs/development-records/defects.md`:

- `DFC-3342`: 「CR-916 が仕様を当てた（BGQA83 の問 5）。取次が ping でページの生死を確かめ、2 つ目の接続が来たらすぐ問い合わせる。コードは CR-916 の 5 節の波 A」
- 新しい不具合（PR 167 の Verifier の F1）: 「タスクグループパネルを最も狭く（実幅 114 px）すると、頭の並びの左端が 12 px になり、折りたたみ込んだ数（`HF-12`、例「▾ 42」）がパネルの左の端より外へ出て切れる。原因: `IMPS-1253` の床がタスクグループの並びの 4 列だけから決まり、頭の並びと数を数えていない。CR-916 が `IMPS-1253` を直した（仕様）。コードは CR-916 の 5 節の波 B。PR 163（頭の並びを 7 つに）で見えるようになった」
