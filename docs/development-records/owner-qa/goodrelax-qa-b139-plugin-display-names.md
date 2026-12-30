# GoodRelax Scheduler のプラグインの名と、Relay と CLI の名

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

🔄 *残 0 ✅*

作成 2026-12-30 20:30 JST、書き直し 2026-12-30 22:00 JST（Designer の席。BOSS-Coordinator の頼み）。数は develop `4f9d26c0`・PR 304 `ceaacdf8`・PR 310 `6a5963ec` で測った。

## 決まったこと

| 問い | 決定 | 裁定 |
|:---|:---|:---|
| ✅ 名の向き | 「短い名前はリポジトリ名と同じ(-役割)でOK。 表示名はGoodRelax で始めよう。 略さずだ。 CLIも略しない。」（別の BOSS の席がオーナーから受けた言葉） | 統合役が番号を付ける |
| ✅ プラグインの数 | 1 つにして、GRS Relay と GRS CLI を両方入れる。「ちょい待ち。 RelayとCLIでプラグイン分ける気？ 分けないよ。」「GRS RelayとGRS CLIをセットでプラグインにする。再考しろ。」 | 統合役が番号を付ける |
| ✅ 変える範囲と時期 | b —— β の前に、全部を略さない名に変える。「b 不適切な命名は技術負債となる。 必ずβ版の前に直す。」過去のリリースノートは変えない | 統合役が番号を付ける |
| 🔄 *✅ 問 1. プラグインの表示名と名* | 🔄 *a —— 表示名 `GoodRelax Scheduler`、名と marketplace の名 `gr-scheduler`。入れる命令は `/plugin install gr-scheduler@gr-scheduler`。「a」* | 🔄 *統合役が番号を付ける* |
| 🔄 *✅ 問 2. Relay と CLI の名* | 🔄 *a —— `GoodRelax Scheduler Relay` と `GoodRelax Scheduler Command Line Interface`。製品の略称 `GRS` を含む名（GRS JSON・GRS.html・GRS のページ）は変えない。「a   ただし、上記の★参照。」（★は問 2-2）* | 🔄 *統合役が番号を付ける* |
| 🔄 *✅ 問 3. 識別子・ファイル名・命令名* | 🔄 *a —— β の前に、公開済みの `grs-relay` の名も含めて、下の表の新しい名にする。「a」* | 🔄 *統合役が番号を付ける* |
| ✅ 製品の正式な名 | `GoodRelax Scheduler`。略称は `GRS`。日本語に訳さない | 用語集 `U-45` |

### 🔄 *1 つのプラグインの形*

```text
plugins/gr-scheduler/
+- .claude-plugin/plugin.json        name gr-scheduler, displayName GoodRelax Scheduler
+- .mcp.json                         MCP server gr-scheduler-relay: node ${CLAUDE_PLUGIN_ROOT}/server/gr-scheduler-relay.mjs
+- server/gr-scheduler-relay.mjs     the relay (PR 304 copies it from the .mcpb byte for byte)
+- cli/gr-scheduler-cli.mjs          the CLI as one file (PR 310: tools/grs-cli/build-standalone.mjs --out)
+- skills/gr-scheduler-cli/SKILL.md  tells the AI to run node "${CLAUDE_PLUGIN_ROOT}/cli/gr-scheduler-cli.mjs" <tool> ...
+- README.md, README-ja.md, LICENSE, NOTICE
```

- 🔄 *CLI は `bin/` に置かない（claude.ai と Cowork は `bin/` を持つプラグインを入れない）。AI はスキルが示すパスで CLI を走らせる。*
- 🔄 *プラグインは PC の Node.js を使い、CLI の条件（Node.js 20.19 以降の 20 系か 22.12 以降）が全体の条件になる。*
- 🔄 *PR 304 の生成器は、CLI の 1 ファイルも作って写すように直す。*

### 🔄 *新しい名*

| 🔄 *今の名* | 🔄 *新しい名* |
|:---|:---|
| 🔄 *GRS Relay・GRS CLI（文の中の名）* | 🔄 *GoodRelax Scheduler Relay・GoodRelax Scheduler Command Line Interface* |
| 🔄 *`grs-relay.mcpb`・`grs-relay.mcpb.sha256`・`grs-relay.mjs`* | 🔄 *`gr-scheduler-relay.mcpb`・`gr-scheduler-relay.mcpb.sha256`・`gr-scheduler-relay.mjs`* |
| 🔄 *`.mcpb` の `name`・MCP の `serverInfo` の名・プラグインの中の MCP サーバーの名* | 🔄 *`gr-scheduler-relay`* |
| 🔄 *`grs-relay://` の URI 2 つ* | 🔄 *`gr-scheduler-relay://`* |
| 🔄 *プラグインの `name`（`grs-relay`）* | 🔄 *`gr-scheduler`* |
| 🔄 *CLI の命令名・ファイル名・`--writerName` の既定値（`grs-cli`）* | 🔄 *`gr-scheduler-cli`* |
| 🔄 *CLI を AI に教えるスキル（新しい名）* | 🔄 *`gr-scheduler-cli`（AI には `gr-scheduler:gr-scheduler-cli` と見える）* |

- 🔄 *変える数は、過去のリリースノートを除いて 1,244 か所（GRS Relay 803・GRS CLI 119・grs-relay 267・grs-cli 55）。数えた命令は `/mnt/project-files/plugin-names/scope.sh`。*
- 🔄 *Alpha から使う人は、古い拡張機能を消して新しいファイルを入れ直す。リリースノートに手順を書く。*

## 🔄 *✅ 問 2-2. 「Relay」と「接続」が重なる名を、どう直すか*

🔄 *オーナーの★「Relay Connection とか Relay 接続 とかって何？頭痛が痛いの？」に答える。Relay はつなぐ物なので、「Relay 接続ダイアログ」「Relay Connection」は同じ意味を 2 度言う。席は、名として並ぶ所（ダイアログの題と面の名）を直し、「接続する」という動きを言う文は残すことを勧める。*

### 🔄 *「Relay」と「接続・Connection」が並ぶ所（PR 310 で数えた）*

| 🔄 *種類* | 🔄 *数* | 🔄 *中身* |
|:---|:---|:---|
| 🔄 *画面の文字（`display-words.json`。元と写しで各 6）* | 🔄 *12* | 🔄 *ダイアログの題（日英）と、知らせ `RS-100` の手順の 2 行（日英）* |
| 🔄 *ダウンロードページ* | 🔄 *4* | 🔄 *「GRS Relay 接続ダイアログ」「GRS Relay Connection dialog」が英日で各 2* |
| 🔄 *用語集（`U-69` の表と元の JSON）* | 🔄 *6* | 🔄 *`GRS Relay Connection Dialog`・「GRS Relay 接続ダイアログ」* |
| 🔄 *ほかの仕様書の文* | 🔄 *5* | 🔄 *面の名の `GRS Relay Connection Dialog`* |
| 🔄 *生成物（`dist/index.html`・`docs/grs-beta.html`）* | 🔄 *16* | 🔄 *画面の文字の写し* |
| 🔄 *コードと試験の文（面の名）* | 🔄 *25* | 🔄 *面の名の `GRS Relay Connection Dialog`（コード 8・試験 17）* |
| 🔄 *コード・試験・仕様書の識別子* | 🔄 *292* | 🔄 *`relayConnectionDialog`・`cancelRelayConnectionDialog`・`isRelayConnectionSurface`・`relayConnectionAsked` ほか（コード 68・試験 171・仕様書 53）。ファイル名 2 本（`relay-connection-dialog.ts` ほか）* |
| 🔄 *AI 向けの説明・README* | 🔄 *0* | 🔄 *—* |

🔄 *数えた命令: `git grep -o -I -E "Relay (Connection|接続)" pr310 -- <置き場> | wc -l` と、識別子は `git grep -o -I -E "[a-z][A-Za-z]*RelayConnection[A-Za-z]*|relayConnection[A-Za-z]*|relay-connection[a-z-]*" pr310 -- <置き場> | wc -l`。*

### 🔄 *直す文（推奨 a）*

| 🔄 *#* | 🔄 *場所* | 🔄 *今の文* | 🔄 *直した文* |
|:---|:---|:---|:---|
| 🔄 *1* | 🔄 *ダイアログの題（日）* | 🔄 *GRS Relay 接続ダイアログ* | 🔄 *GoodRelax Scheduler Relay* |
| 🔄 *2* | 🔄 *ダイアログの題（英）* | 🔄 *GRS Relay Connection* | 🔄 *GoodRelax Scheduler Relay* |
| 🔄 *3* | 🔄 *知らせ `RS-100` の手順 2（日）* | 🔄 *GRS Relay 接続ダイアログの「接続する」をもう一度押してください。* | 🔄 *「GoodRelax Scheduler Relay」ダイアログの「接続する」をもう一度押してください。* |
| 🔄 *4* | 🔄 *知らせ `RS-100` の手順 3（日）* | 🔄 *…AI が答えたアドレスを GRS Relay 接続ダイアログに貼り直してください。* | 🔄 *…AI が答えたアドレスを「GoodRelax Scheduler Relay」ダイアログに貼り直してください。* |
| 🔄 *5* | 🔄 *知らせ `RS-100` の手順 2（英）* | 🔄 *Press Connect in the GRS Relay Connection Dialog again.* | 🔄 *Press Connect in the GoodRelax Scheduler Relay dialog again.* |
| 🔄 *6* | 🔄 *知らせ `RS-100` の手順 3（英）* | 🔄 *…paste the address that the AI answers into the GRS Relay Connection Dialog.* | 🔄 *…paste the address that the AI answers into the GoodRelax Scheduler Relay dialog.* |
| 🔄 *7* | 🔄 *ダウンロードページ（英、2 か所）* | 🔄 *the GRS Relay Connection dialog* | 🔄 *the GoodRelax Scheduler Relay dialog* |
| 🔄 *8* | 🔄 *ダウンロードページ（日、2 か所）* | 🔄 *GRS Relay 接続ダイアログ* | 🔄 *「GoodRelax Scheduler Relay」ダイアログ* |
| 🔄 *9* | 🔄 *用語集 `U-69` と面の名* | 🔄 *`GRS Relay Connection Dialog`・「GRS Relay 接続ダイアログ」* | 🔄 *`GoodRelax Scheduler Relay Dialog`・「GoodRelax Scheduler Relay ダイアログ」* |
| 🔄 *10* | 🔄 *識別子とファイル名* | 🔄 *`relayConnectionDialog`・`RelayConnection…`・`relayConnection…`・`relay-connection-dialog`* | 🔄 *`relayDialog`・`RelayDialog…`・`relayDialog…`・`relay-dialog`（例: `cancelRelayConnectionDialog` → `cancelRelayDialog`、`relayConnectionAsked` → `relayDialogAsked`）。`relayDialog` を含む名は今 0 件で、ぶつからない* |

### 🔄 *残す文（「接続する」は動きを言う）*

| 🔄 *場所* | 🔄 *文* | 🔄 *残す理由* |
|:---|:---|:---|
| 🔄 *ダイアログのボタン* | 🔄 *接続する（Connect）* | 🔄 *押すと起きる動きの名で、Relay と並ばない* |
| 🔄 *知らせ `RS-90`* | 🔄 *GRS Relay との接続が切れました（The connection to GRS Relay was lost.）* | 🔄 *「つながりが切れた」という出来事を言う。名の重ねではない。GRS Relay だけを新しい名にする* |
| 🔄 *知らせ `RS-104`* | 🔄 *GRS Relay が接続を断りました（GRS Relay refused the connection.）* | 🔄 *同じく出来事を言う。GRS Relay だけを新しい名にする* |
| 🔄 *知らせ `RS-100` の本文* | 🔄 *GRS は GRS Relay に接続できませんでした（GRS could not connect to GRS Relay.）* | 🔄 *動詞の「接続する」。GRS Relay だけを新しい名にする* |
| 🔄 *問い `QN-18`・`QN-19`* | 🔄 *…GRS Relay に接続できません（…cannot connect to GRS Relay.）* | 🔄 *動詞の「接続する」。GRS Relay だけを新しい名にする* |
| 🔄 *言葉の表 `UW-10`* | 🔄 *接続する（connect）* | 🔄 *動詞の定義。説明の中の GRS Relay だけを新しい名にする* |
| 🔄 *コードの `relayLink` ほか（381 か所）* | 🔄 *ページと Relay の間の線を言う内の名* | 🔄 *画面にも AI 向けの説明にも出ない。Relay と「接続」の重ねでもない* |

| 選択肢 | 内容 | 変わること |
|:---|:---|:---|
| **a（推奨）** | 🔄 *「直す文」の表の 10 行を直し、「残す文」の表の文は GRS Relay だけを新しい名にして残す* | 🔄 *名から重なりが消える。ダイアログの題は Relay の名「GoodRelax Scheduler Relay」（25 字）だけになる。画面で収まるかは、直す PR が狭い幅の画面写しで確かめる* |
| b | 🔄 *a に加え、「残す文」の知らせと問いからも「接続」を消す（例:「GoodRelax Scheduler Relay とのつながりが切れました」）* | 🔄 *重なりの疑いがある文も残らない。用語集の動詞「接続する」と画面の語が離れる* |

回答:a

## 自由欄

回答:
