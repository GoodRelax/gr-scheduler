// File: cr-731-clauses: CR-731 spec-only clauses: the MUST and MUST NOT sentences of FR-155, T-373 and T-340, copied byte for byte from docs/spec

export const FR_155_MACHINE_ROWS_APPLIED =
  '`GRS` は、修正案を、修正方法が「機械」の行を 表 T-373 の結びの順で当て終えた後の姿で作ること。'

export const FR_155_SAVE_THEN_ONE_BUNDLE =
  '照らした行のすべてが、押した時と同じ修正前と修正後で残っているとき、`GRS` は、照らした行の直しを 1 つのバッチとして発行すること。'

export const FR_155_NOT_WRITTEN_NO_FIX =
  'もしバックアップを書けなかった場合（作成者が選ばなかった・作成者が開いたファイルを選んだ（`IMPS-647`）・作成者が上書きを断った・ブラウザーが書き込みを断った）、`GRS` は、直さないこと。'

export const FR_155_REFUSED_NONE_APPLIED =
  'もしバッチのどれかを命令が断った場合、`GRS` は、バッチの全部を当てないこと。'

export const FR_155_LOG_ROWS_ADDED =
  '`GRS` が直したとき、`GRS` は、直した行を 表 T-374 の修正の記録の表に足すこと。'

export const FR_155_NOTHING_IN_THE_DOCUMENT =
  '`GRS` は、修正案・チェック・選んだ択・書き換えた日付・修正の記録と、修正案の表と修正の記録の表の列のフィルターと並べ替えを、文書に書かないこと。'

export const FR_155_AGENT_API_ISSUES_WITHOUT_SAVING =
  'AI が `AM-32` を呼んだとき、`GRS` は、先に保存しないこと（利用者の裁定、CR-803）。'

// Why: CR-735 (JDG-1954) retired the T-373 preface that sent a derived pair to the hand; T-310 VC-9 now says a
// derived parent is not judged, so no FA-9 to FA-12 row stands on that pair at all.
export const T_310_STATED_PARENT_ONLY =
  '⭐ 親と子は、子の `parentTaskUid` が指す親（明記の親）だけで組む —— `FR-135` で導いた親では判じない。'

export const T_340_NOTHING_MOVES_ON_FAILURE =
  'もし書けなかった場合、`GRS` は、表 T-340 のどの行のものも動かさないこと。'

export const T_340_SX_2_ROW =
  '| SX-2 | 表 T-024 のうち「`IC-2` に出す」の欄が「出す」の、`IO-2` 以外の形式（`IC-2` で選んで書いたとき） | エクスポート。`GRS` は、`fileFlow/documentFileWriteEnded` を送ること。 | `GRS` は、未保存の編集を変えないこと。 | `GRS` は、ヘッダーのファイルの状態を変えないこと。 | `GRS` は、上書きする先を変えないこと —— エクスポートした先は交換や絵のためのファイルであり、この文書のファイルではない |'

export const T_340_SX_3_ROW =
  '| SX-3 | 直す前のバックアップの `GRS JSON`（`FR-155` の 表 T-109 の `IC-158`、提案する名は 表 T-346 の `RW-15`） | バックアップ。`GRS` は、表 T-290 の `fileFlow/diagnosticFixBackupSaved` を送ること。 | `GRS` は、未保存の編集を変えないこと —— バックアップはこの文書の作業のファイルではない | `GRS` は、ヘッダーのファイルの状態を変えないこと。 | `GRS` は、上書きする先を変えないこと —— バックアップを上書きする先にすると、次の `SK-11` が直した文書でバックアップを潰す |'

