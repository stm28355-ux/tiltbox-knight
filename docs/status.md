# 今の状況（次の会話・予約の回は、ここから続ける）

- 今どこ（12/22 09:25）：企画・心臓部・試作・中身・釣り合い・絵と演出・押して通す確かめ・写真（はみ出し 0 件）まで済み。下請けの確かめ1回目を走らせている（報告は scratchpad の review1/report.md）。GitHub（公開）と Pages：https://github.com/stm28355-ux/tiltbox-knight 、https://stm28355-ux.github.io/tiltbox-knight/ 。
- 次にやること：
  1. 下請けの報告を1件ずつ再現して直す（直した物・残した物は decisions に）。
  2. 必要なら下請けの確かめ2回目（2回まで）。
  3. 1.0.0（version.js・package.json・README の版）→ タグ → push → Pages の確かめ。
  4. ふり返り（docs/retrospective.md）・成績表（表1・予想と答え・単調さ）・記憶・game-build の手順書。
- 釣り合い（12/22 09:15）：人に近いボット 16回で16回、素直 16回で11回。章ごとの手 24・24・28・31・33。単調さ：ずっと続く作業 50%。
- 毎回の決まり：game-build の手順書に従う。試しの物は scratchpad に。部屋の束は `node tools/gen-rooms.mjs 12 20000` で作り直す（src/core/rooms.js を手で直さない）。
- 確かめ方：`npm test`、`npm run check`、`node tools/bot.mjs --seeds 8 --kind human|naive|smart`、`node tools/shots.mjs <scratchpad>/shots`
- プレビュー：ClaudeCode/.claude/launch.json の tiltbox-knight（ポート 5281）。場面は `?test=start` ほか（main.js の scene）。
- 週の上限：始め 24%（12/22 08:40）、09:25 で 27%。5時間枠は 09:25 で 61%（12:10 に戻る。別の会話の Glimmer Glade と分け合う）。
